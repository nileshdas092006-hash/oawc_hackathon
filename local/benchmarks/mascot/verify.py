from pathlib import Path
import os
import subprocess

def cases():
    row = lambda lo, hi: [int(lo <= i <= hi) for i in range(1, 91)]
    yield [row(55,90), row(1,80), row(60,90)], 1
    yield [row(55,90), row(1,59), row(60,90)], 0
    yield [row(55,56), row(1,90), row(1,90)], 0
    yield [[2]*90, row(1,90), row(1,90)], 0

if __name__ == '__main__':
    subprocess.run(['Scripts/setup-ssl.sh','3'], check=True)
    for rows, expected in cases():
        for i, row in enumerate(rows):
            Path('Player-Data/Input-P%d-0'%i).write_text(' '.join(map(str,row))+'\n')
        result = subprocess.run(['Scripts/mascot.sh','calendar','-e'], env=dict(os.environ,PLAYERS='3'),
                                text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,timeout=240)
        if result.returncode or 'DDRES=%d'%expected not in result.stdout:
            raise RuntimeError(result.stdout[-1500:])
        print('Synthetic MASCOT case passed',expected)

