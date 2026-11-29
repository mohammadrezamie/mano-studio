"""Bounded UTF-8 input and transactional writes for workspace documents."""
from PySide6.QtCore import QIODevice, QSaveFile

MAX_INPUT_BYTES = 2_000_000


def read_document(path):
    with path.open("rb") as stream:
        data = stream.read(MAX_INPUT_BYTES + 1)
    if len(data) > MAX_INPUT_BYTES:
        raise ValueError("Input file too large")
    return data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")


def save_document(path, text):
    data = text.encode("utf-8")
    if len(data) > MAX_INPUT_BYTES:
        raise ValueError("Document file too large")
    output = QSaveFile(str(path))
    if not output.open(QIODevice.OpenModeFlag.WriteOnly):
        raise OSError(output.errorString())
    if output.write(data) != len(data):
        output.cancelWriting()
        raise OSError(output.errorString())
    if not output.commit():
        raise OSError(output.errorString())
