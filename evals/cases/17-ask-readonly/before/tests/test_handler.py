from src.handler import normalise_group


def test_normalise_group_trims_and_uppercases():
    assert normalise_group(" gt001 ") == "GT001"