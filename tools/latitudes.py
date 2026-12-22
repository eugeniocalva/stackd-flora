# Writes src/engine/latitudes.txt: how far north each time zone's main town is, in whole degrees.
#   pip install tzdata && python tools/latitudes.py
# The time zone database is in the public domain. Run it again only when new zones appear.
import os
import re
import tzdata

folder = os.path.join(os.path.dirname(tzdata.__file__), 'zoneinfo')


def lines(name):
    with open(os.path.join(folder, name), encoding='utf-8') as file:
        return [line.rstrip('\n') for line in file if not line.startswith('#')]


north = {}
for name in ('zone.tab', 'zone1970.tab'):
    for line in lines(name):
        _, place, zone = line.split('\t')[:3]
        sign, degrees, minutes = re.match(r'([+-])(\d\d)(\d\d)', place).groups()
        north.setdefault(zone, round((int(degrees) + int(minutes) / 60) * (-1 if sign == '-' else 1)))

# Older names of the same zones: phones still use some, such as Asia/Calcutta.
links = dict(reversed(line.split()[1:3]) for line in lines('tzdata.zi') if line.startswith('L '))
for name in links:
    zone = name
    while zone not in north and zone in links:
        zone = links[zone]
    if zone in north:
        north.setdefault(name, north[zone])

by_degree = {}
for zone, degrees in sorted(north.items()):
    by_degree.setdefault(degrees, []).append(zone)
with open('src/engine/latitudes.txt', 'w', encoding='utf-8', newline='\n') as file:
    for degrees in sorted(by_degree):
        file.write(f'{degrees} {" ".join(by_degree[degrees])}\n')
print(len(north), 'zones')
