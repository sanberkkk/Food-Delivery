from app.models import DishIn, MenuConstraints, SolveRequest
from app.params import model_params


def test_defaults_follow_model_params_yaml():
    p = model_params()
    c = MenuConstraints()
    assert c.days == p["days"]
    assert c.maxDailyDishes == p["maxDailyDishes"]
    assert c.maxWeekMenu == p["maxWeekMenu"]
    assert c.minBatch == p["minBatch"]
    assert c.maxRepeat == p["maxRepeat"]
    assert c.varietyPenalty == p["varietyPenalty"]
    assert c.beta == p["beta"]
    assert c.neutralScore == p["neutralScore"]
    req = SolveRequest(hubId="h", dishes=[DishIn(id="d")], users=[])
    assert req.timeLimitSec == p["timeLimitSec"]
    assert req.workers == p["workers"]
    assert req.constraints.varietyPenalty == p["varietyPenalty"]
    # β dosyada durur; amaç fonksiyonu onu okumaz (EM normalleştirmesi yok).
    assert "beta" in p
