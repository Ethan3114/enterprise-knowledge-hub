"""发布前的评测检查：「评测不达标则拦截」开关的判断逻辑。

规则：
  - 没开开关：不拦截；发布时如果刚好有一次评测评的就是这份草稿，会把它的结果记到新版本上。
  - 开了开关：必须有一次「评的正是当前草稿」的评测，并且通过率不低于达标线才能发布；
    草稿改过就要重新评测（用配置指纹判断），评测集是空的也不能发布。
    只有平台管理员可以在弹窗里点「仍然发布」强行发布（会记审计日志）。
"""

from . import eval_store
from .eval_runner import config_hash


def publish_check(app_id: str, draft: dict) -> dict:
    gate = eval_store.get_gate(app_id)
    case_count = eval_store.count_cases(app_id)
    run = eval_store.latest_run_for_hash(app_id, config_hash(draft))
    reason = ""
    if gate["enabled"]:
        if case_count == 0:
            reason = "已开启「评测不达标则拦截」，但评测集还是空的，请先添加评测题并运行评测"
        elif run is None:
            reason = "已开启「评测不达标则拦截」，当前草稿还没有评测结果（改过草稿需要重新评测），请先运行评测"
        elif run["total"] and 100 * run["passed"] < gate["minPassRate"] * run["total"]:
            reason = f"评测通过率 {run['passRate']}%，低于达标线 {gate['minPassRate']}%，请修复后再发布"
    return {
        "gate": gate,
        "caseCount": case_count,
        "run": run,
        "ok": not reason,
        "reason": reason,
    }
