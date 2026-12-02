#!/usr/bin/env python3
"""Independent exact-integer and decimal checks against upstream --solve."""
from decimal import Decimal
from pathlib import Path
import os
import subprocess
import sys
import tempfile

app = Path(sys.argv[1])
binary = app / 'Contents/MacOS/GNOME Calculator'
config = tempfile.TemporaryDirectory(prefix='gnome-calculator-math-')
env = dict(os.environ, LC_ALL='C', XDG_CONFIG_HOME=config.name)
profile = os.environ.get('CALCULATOR_SANDBOX_PROFILE')
prefix = ['/usr/bin/sandbox-exec', '-f', profile] if profile else []
cases = [
    ('2+2', '4'),
    ('-21 mod 9', '6'),
    ('21 mod -9', '-6'),
    ('-21 mod -9', '-3'),
    ('(2^256) mod 97', str(pow(2, 256, 97))),
    ('(123456789012345678901234567890 mod 97)',
     str(123456789012345678901234567890 % 97)),
    ('(10^80+1)-10^80', '1'),
    ('(2^200+12345)-2^200', '12345'),
    ('(50!)/((49!))', '50'),
    ('0.1+0.2', '0.3'),
    ('sin(30)', '0.5'),
    ('sqrt(15241578750190521)', '123456789'),
]
for expression, expected in cases:
    completed = subprocess.run([*prefix, str(binary), '--solve', expression], env=env,
                               text=True, capture_output=True, timeout=30)
    actual = completed.stdout.strip().replace('−', '-').replace('×10', 'e')
    if completed.returncode or Decimal(actual) != Decimal(expected):
        raise AssertionError(f'{expression}: {actual!r}; expected {expected!r}; {completed.stderr}')
    print(f'PASS {expression} = {expected}')
print(f'{len(cases)} independent mathematical accuracy checks passed.')
