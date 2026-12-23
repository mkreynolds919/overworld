#!/usr/bin/env bash
# Deploys Overworld: API image to Lambda, front end to S3 + CloudFront
# Usage: ./scripts/deploy.sh [api|web|all]  (default: all)
set -euo pipefail

REGION=us-east-2
STACK=overworld
ECR_REPO=overworld-api
TARGET=${1:-all}

export AWS_PROFILE=overworld AWS_PAGER=""
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
if ! aws sts get-caller-identity > /dev/null 2> /tmp/overworld-sts.err; then
    echo "not logged in ($(head -1 /tmp/overworld-sts.err)), starting SSO login"
    aws sso login
fi 
cd "$(git rev-parse --show-toplevel)"       # go to repo root

log() { printf '\n==> %s\n' "$*"; }         # declare logging and error messaging functions for later
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

# search all vars up instead of relying on shell vars
aws sts get-caller-identity > /dev/null 2>&1 || aws sso login
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY=$ACCOUNT.dkr.ecr.$REGION.amazonaws.com
BUCKET=overworld-web-$ACCOUNT

stack_output() {
    aws cloudformation describe-stacks --stack-name $STACK --region $REGION \
        --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" --output text
}

API_URL=$(stack_output ApiUrl)
[[ $API_URL != None && -n $API_URL ]] || die "stack '$STACK' has no ApiUrl output"

DIST_ID=$(aws cloudfront list-distributions \
    --query "DistributionList.Items[?contains(Origins.Items[0].DomainName, '$BUCKET.')].Id | [0]" \
    --output text)
[[ $DIST_ID != None && -n $DIST_ID ]] || die "no CloudFront distribution for $BUCKET"
CF_DOMAIN=$(aws cloudfront get-distribution --id "$DIST_ID" \
    --query Distribution.DomainName --output text)

deploy_api() {
    [[ -z $(git status --porcelain) ]] || die "commit first: images are tagged with the commit hash"
    local tag image
    tag=$(git rev-parse --short HEAD)
    image=$REGISTRY/$ECR_REPO:$tag

    log "Testing the backend"
    uv run pytest -q

    if aws ecr describe-images --repository-name $ECR_REPO --region $REGION \
            --image-ids imageTag="$tag" > /dev/null 2>&1; then
        log "Image $tag is already in ECR, skipping build and push"
    else 
        log "Building and pushing $tag"
        docker build --provenance=false -t "$image" .
        # Log in through a throwaway Docker config
        DOCKER_CFG=$(mktemp -d)
        trap 'rm -rf "$DOCKER_CFG"' EXIT
        aws ecr get-login-password --region $REGION \
            | DOCKER_CONFIG=$DOCKER_CFG docker login --username AWS --password-stdin "$REGISTRY"
        DOCKER_CONFIG=$DOCKER_CFG docker push "$image"
    fi 

  log "Deploying stack '$STACK' with image $tag"
  sam deploy --template-file infra/template.yaml --stack-name $STACK --region $REGION \
    --capabilities CAPABILITY_IAM --image-repository "$REGISTRY/$ECR_REPO" \
    --parameter-overrides "ImageUri=$image" "CorsOrigins=https://$CF_DOMAIN,http://localhost:5173" \
    --no-fail-on-empty-changeset --no-confirm-changeset


    log "Warming up (the first start after a deploy is slow)"
    curl -sf --retry 5 --retry-all-errors --retry-delay 3 --max-time 30 \
        "$API_URL/health" > /dev/null || die "health check failed: see CloudWatch logs"
    echo "API ok: $API_URL"
}

deploy_web() {
    log "Testing and building the front end"
    (cd web && npx vitest run && VITE_API_URL="$API_URL" npm run build)
    grep -qF "$API_URL" web/dist/assets/*.js || die "the bundle doesn't contain the API URL"

    log "Uploading to s3://$BUCKET"
    aws s3 sync web/dist/assets "s3://$BUCKET/assets" --delete \
        --cache-control "public, max-age=31536000, immutable"
    aws s3 sync web/dist "s3://$BUCKET" --delete --exclude "assets/*" \
        --cache-control "no-cache"

    log "Invalidating CloudFront"
    aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" > /dev/null
    echo "Site: https://$CF_DOMAIN"
}

case $TARGET in 
    api) deploy_api ;;
    web) deploy_web ;;
    all) deploy_api; deploy_web ;;
    *) die "usage: $0 [api|web|all]" ;;
esac