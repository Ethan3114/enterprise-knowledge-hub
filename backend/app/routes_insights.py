"""运营看板（M5）的 HTTP 接口。数据口径见 insights.py。

  GET /insights/overview?range=7d|30d|90d     指标卡、每日趋势、应用排行、热门问题
  GET /insights/knowledge-gaps?range=         知识缺口（反复问却没命中的问题）
  GET /insights/recent-issues?range=          最新差评与转人工

谁能看：平台管理员、知识库管理员（看全部应用的汇总）、应用开发者（只看自己能编辑的应用）。普通用户不能看。
"""

from fastapi import APIRouter, Depends

from . import insights
from .auth import User, require_role
from .errors import AppError

router = APIRouter(prefix="/api/insights")
VIEWERS = ("admin", "manager", "developer")


def _range(value: str) -> str:
    if value not in insights.RANGE_DAYS:
        raise AppError("时间范围不对，可选 7d / 30d / 90d")
    return value


@router.get("/overview")
def read_overview(range: str = "7d", user: User = Depends(require_role(*VIEWERS))) -> dict:
    return insights.overview(user, _range(range))


@router.get("/knowledge-gaps")
def read_gaps(range: str = "30d", user: User = Depends(require_role(*VIEWERS))) -> dict:
    return insights.knowledge_gaps(user, _range(range))


@router.get("/recent-issues")
def read_issues(range: str = "7d", user: User = Depends(require_role(*VIEWERS))) -> dict:
    return insights.recent_issues(user, _range(range))
