# Makes the files in public/recognise from the plant model Iris 9.
#
#   pip install tflite
#   python tools/recognise.py <folder with plants.tflite, labels.txt and model.json>
#
# The three files are at https://huggingface.co/brunopaiva15/iris/tree/v9 (CC BY 4.0).
# What the model learned stays as it is. But it now takes exactly one photo, and it hands over what
# it sees (960 numbers) instead of names. The app works out the names itself, from the weights that
# are still in the file, so that Flora can add plants the model was never taught.
import hashlib, json, struct, sys
from pathlib import Path

import tflite

SHA = 'a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3'
source, target = Path(sys.argv[1]), Path(__file__).parent.parent / 'public' / 'recognise'
file = (source / 'plants.tflite').read_bytes()
assert hashlib.sha256(file).hexdigest() == SHA, 'this is not Iris 9'
data = bytearray(file)

# A size of -1 means "any number of photos", which the engine in the app does not take.
for at in range(0, len(data) - 8, 4):
    if struct.unpack_from('<ii', data, at) in ((2, -1), (4, -1)):
        struct.pack_into('<i', data, at + 4, 1)

model = tflite.Model.GetRootAs(data, 0)
graph = model.Subgraphs(0)


def kind(operator):
    code = model.OperatorCodes(operator.OpcodeIndex())
    return max(code.BuiltinCode(), code.DeprecatedBuiltinCode())


operators = [graph.Operators(i) for i in range(graph.OperatorsLength())]
last = [one for one in operators if kind(one) == tflite.BuiltinOperator.FULLY_CONNECTED][-1]
seen, *kept = (int(tensor) for tensor in last.InputsAsNumpy())


def place(tensor):
    """Where the numbers behind this tensor start in the file, and how many there are. They are half floats."""
    [half] = [int(one.InputsAsNumpy()[0]) for one in operators if tensor in one.OutputsAsNumpy()]
    assert graph.Tensors(half).Type() == tflite.TensorType.FLOAT16
    buffer = model.Buffers(graph.Tensors(half).Buffer())
    return buffer._tab.Vector(buffer._tab.Offset(4)), buffer.DataLength() // 2


(weights, many), (bias, count) = map(place, kept)
width = many // count
assert list(graph.Tensors(seen).ShapeAsNumpy()) == [1, width]

struct.pack_into('<i', data, graph._tab.Vector(graph._tab.Offset(8)), seen)
output = model.SignatureDefs(0).Outputs(0)
struct.pack_into('<I', data, output._tab.Pos + output._tab.Offset(6), seen)

labels = (source / 'labels.txt').read_text().split()
about = json.loads((source / 'model.json').read_text(encoding='utf-8'))
species, indoor = about['species'], set(about['masks']['indoor'])
assert len(labels) == count
target.mkdir(parents=True, exist_ok=True)
(target / 'plants.tflite').write_bytes(data)
(target / 'names.json').write_text(
    json.dumps(
        {
            'width': width,
            'weights': weights,
            'bias': bias,
            'indoor': ''.join('1' if one in indoor else '0' for one in labels),
            'names': [species[one] for one in labels],
        },
        ensure_ascii=False,
        indent=0,
    )
    + '\n',
    encoding='utf-8',
    newline='\n',
)
print(f'{count} names, {width} numbers each, weights at {weights}, bias at {bias}')
