#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./harness.sh

exec bash "${drt_harness_dir}/env.debug.sh"
