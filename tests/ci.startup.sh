#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./set-env.sh
source ./harness.sh

bash "${drt_harness_dir}/ci.startup.sh" "$@"
