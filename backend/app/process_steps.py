"""回答的「过程条」。

一次回答可能经过好几步（现在只有「知识库搜索」，以后会有规划、调用工具等）。
每一步开始和结束时，后端通过流式接口发出一个 type=step 的事件，页面据此画出过程条；
全部步骤同时存进消息的 steps 字段，刷新页面后过程条还在。

一步的结构：
  id         这一步的代号，例如 retrieval
  name       给人看的名字，例如「知识库搜索」
  status     running（进行中）/ done（完成）/ failed（失败）
  detail     一句话说明，例如「命中 3 条资料」
  durationMs 耗时（毫秒），进行中为 null
"""

import time


class StepLog:
    """记录一次回答里的所有步骤，并生成要发给页面的事件。"""

    def __init__(self) -> None:
        self.steps: list[dict] = []
        self._started_at: dict[str, float] = {}

    def start(self, step_id: str, name: str) -> dict:
        step = {"id": step_id, "name": name, "status": "running", "detail": "", "durationMs": None}
        self.steps.append(step)
        self._started_at[step_id] = time.perf_counter()
        return {"type": "step", **step}

    def finish(self, step_id: str, detail: str = "", status: str = "done", duration_ms: int | None = None,
               **extra) -> dict:
        step = next(item for item in self.steps if item["id"] == step_id)
        step["status"] = status
        step["detail"] = detail
        if duration_ms is None and step_id in self._started_at:
            duration_ms = int((time.perf_counter() - self._started_at[step_id]) * 1000)
        step["durationMs"] = duration_ms
        step.update(extra)
        return {"type": "step", **step}

    def start_with(self, step_id: str, name: str, **extra) -> dict:
        """开始一步并带上额外信息（比如工具调用的参数），页面可以展开查看。"""
        event = self.start(step_id, name)
        self.steps[-1].update(extra)
        return {**event, **extra}

    @classmethod
    def restore(cls, steps: list[dict]) -> "StepLog":
        """从存下来的步骤恢复（Agent 暂停后继续时用）。"""
        log = cls()
        log.steps = steps
        return log

    def fail_open_steps(self, message: str) -> None:
        """回答中途出错时，把还在进行中的步骤标成失败，过程条才不会一直转圈。"""
        for step in self.steps:
            if step["status"] == "running":
                self.finish(step["id"], message[:80], "failed")

    def stop_open_steps(self, message: str = "已停止生成") -> None:
        """用户停止生成时，进行中的步骤记成终止。已经完成的步骤保持完成，不要记成失败。"""
        for step in self.steps:
            if step["status"] == "running":
                self.finish(step["id"], message[:80], "stopped", nodeStatus="stopped")
