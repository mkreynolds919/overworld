FROM python:3.12-slim

# copy uv program from official image instead of installing with pip
COPY --from=ghcr.io/astral-sh/uv:0.12.21 /uv /uvx /bin/
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.0.1 /lambda-adapter /opt/extensions/lambda-adapter
# set working dir, precompile python into bytecode for faster cold start
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy
ENV AWS_LWA_PORT=8000 \
    AWS_LWA_READINESS_CHECK_PATH=/health
# Copy just the dependencies (no dev dependencies like ruff/pytest)
# This gets cached and reused until the two files below get changed
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \ 
    uv sync --frozen --no-dev --no-install-project

# copy code over, then install the project
COPY README.md ./
COPY src/ ./src/
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev

# copy processed data, nothing else
COPY data/processed/ ./data/processed/

ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000
COPY logging.json ./
CMD ["uvicorn", "overworld.api.app:app", "--host", "0.0.0.0", "--port", "8000"]
