#!/bin/bash
# Source this file from the tests folder. It sets drt_harness_dir to the @jahia/cypress package in
# node_modules. It stops the script when that package is missing or its version is not the version
# in package.json. The scripts never download the harness.

drt_harness_dir="${PWD}/node_modules/@jahia/cypress"
drt_harness_wanted=$(node -p "require(process.argv[1]).devDependencies['@jahia/cypress']" "${PWD}/package.json")
drt_harness_found=$(node -p "require(process.argv[1]).version" "${drt_harness_dir}/package.json" 2> /dev/null || true)

if [[ "${drt_harness_found}" != "${drt_harness_wanted}" ]]; then
  echo "ERROR: tests/node_modules does not contain @jahia/cypress@${drt_harness_wanted} (found: ${drt_harness_found:-none})." >&2
  echo "Run this command in tests/: YARN_IGNORE_PATH=1 CYPRESS_INSTALL_BINARY=0 npx --yes yarn@1.22.22 install --frozen-lockfile" >&2
  exit 1
fi

echo "Using @jahia/cypress@${drt_harness_found} from node_modules..."
unset drt_harness_wanted drt_harness_found
