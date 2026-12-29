"""本机服务入口。"""

import json
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .app_store import seed_builtin_apps
from .clean_seed import seed_clean_app, upgrade_clean_app
from .site_seed import seed_site_bundle
from .errors import AppError
from . import migrate_secrets
from .migrate_enterprise import adopt_legacy_conversations
from .routes import router
from .routes_agent import router as agent_router
from .routes_apps import router as apps_router
from .routes_auth import router as auth_router
from .routes_dsl import router as dsl_router
from .routes_enterprise import router as enterprise_router
from .routes_flow import router as flow_router
from .routes_handoff import router as handoff_router
from .routes_eval import router as eval_router
from .routes_external import router as external_router, v1 as v1_router
from .routes_insights import router as insights_router
from .routes_site import router as site_router
from .routes_kb import router as kb_router
from .routes_tools import router as tools_router
from .custom_civil.routes import router as civil_router
from .demo_data import seed_demo_data
from .eval_store import fail_stale_runs
from .flow_trigger import start_scheduler
from .run_expiry import start_sweeper
from .store import startup
from .store_tools import seed_system_tools
from .store_users import ensure_default_admin, flag_default_password_admin


class UTF8JSONResponse(JSONResponse):
    def render(self, content) -> bytes:
        return json.dumps(content, ensure_ascii=False).encode("utf-8")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    startup()
    # 第一次启动：建默认管理员；升级前的明文密钥加密；没有主人的老对话划给管理员。
    ensure_default_admin()
    flag_default_password_admin()
    # B4：服务商密钥搬进密钥库、旧格式密文换成新格式（可重复运行）。
    migrate_secrets.run()
    adopt_legacy_conversations()
    # 内置应用（写文章、写周报等）可通过 HUB_SKIP_BUILTIN_SEED=1 关闭，避免清空后重启被重新灌入。
    if os.environ.get("HUB_SKIP_BUILTIN_SEED", "").strip().lower() not in {"1", "true", "yes"}:
        seed_builtin_apps()
        # 工地资料柜和三个窗口：查规范、施工日志、报销单。
        seed_site_bundle()
        seed_clean_app()
        upgrade_clean_app()
    # M4：内置工具和演示用的订单/工单数据（已存在就不动）。
    seed_system_tools()
    seed_demo_data()
    # M5：上次退出时还在跑的评测线程已经没了，标成失败，免得页面一直转圈。
    fail_stale_runs()
    # B3：停着没人理的运行定时自动过期。
    start_sweeper()
    start_scheduler()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="企业知识库中台", default_response_class=UTF8JSONResponse, lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:4173", "http://localhost:4173"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AppError)
    async def handle_app_error(_request, error: AppError):
        return UTF8JSONResponse({"detail": error.message}, status_code=error.status_code)

    app.include_router(router)
    app.include_router(apps_router)
    app.include_router(dsl_router)
    app.include_router(kb_router)
    app.include_router(auth_router)
    app.include_router(enterprise_router)
    app.include_router(tools_router)
    app.include_router(agent_router)
    app.include_router(eval_router)
    app.include_router(external_router)
    app.include_router(v1_router)
    app.include_router(insights_router)
    app.include_router(flow_router)
    app.include_router(handoff_router)
    app.include_router(site_router)
    app.include_router(civil_router)
    return app


app = create_app()
