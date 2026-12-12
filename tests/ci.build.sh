#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./set-env.sh
source ./harness.sh

# @jahia/cypress ci.build copies ../target/*-SNAPSHOT.jar into ./artifacts and the test
# image deploys every jar it finds there. Start empty so that a jar from an earlier
# version is never deployed next to the current one.
rm -rf ./artifacts

# BuildKit reads env.Dockerfile.dockerignore next to env.Dockerfile and ignores ./.dockerignore.
# The upstream file does not exclude .env. Run the upstream build from a copy without that file.
build_dir=$(mktemp -d)
trap 'rm -rf "${build_dir}"' EXIT
cp "${drt_harness_dir}/ci.build.sh" "${drt_harness_dir}/set-env.sh" "${drt_harness_dir}/env.Dockerfile" "${build_dir}/"

# The image installs the dependencies with this Yarn Classic version (package.json packageManager).
export YARN_VERSION="${YARN_VERSION:-1.22.22}"
bash "${build_dir}/ci.build.sh"
