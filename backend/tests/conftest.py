import pytest
import main


# Tests must not call the real Crossref: it is slow and needs the internet.
# By default every lookup finds nothing. Tests that need a record override this.
@pytest.fixture(autouse=True)
def no_crossref(monkeypatch):
    monkeypatch.setattr(main, "findRecord", lambda ref: (404, "No matches in database"))
