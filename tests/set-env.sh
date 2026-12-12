#!/bin/bash
# Source this file from the tests folder. It reads .env, or .env.example when .env is missing,
# and exports each variable it sets.

drt_env_file=.env.example
if [[ -f .env ]]; then
  drt_env_file=.env
fi

# shellcheck source=/dev/null
source "./${drt_env_file}"
while IFS='=' read -r drt_env_name _ || [[ -n "${drt_env_name}" ]]; do
  if [[ "${drt_env_name}" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]]; then
    export "${drt_env_name?}"
  fi
done < "./${drt_env_file}"

unset drt_env_file drt_env_name
