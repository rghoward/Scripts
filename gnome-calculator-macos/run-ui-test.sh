#!/bin/bash
set -euo pipefail
shim="$1"
shift
# Set this after /bin/bash starts: SIP strips DYLD_* before shell startup.
export DYLD_INSERT_LIBRARIES="$shim"
exec "$@"
