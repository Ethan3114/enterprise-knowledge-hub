"""查规范、施工日志、报销单。登录后就能用，不需要单独配模型。"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field

from .auth import User, current_user
from .site_catalog import build_log, catalog_by_shelf, check_expense, lookup

router = APIRouter(prefix="/api/site")


class LookupIn(BaseModel):
    question: str = ""


class LogIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    date: str = ""
    day_weather: str = Field(default="", alias="dayWeather")
    night_weather: str = Field(default="", alias="nightWeather")
    wind: str = ""
    temperature: str = ""
    place: str = ""
    work: str = ""
    crew: str = ""
    machines: str = ""
    quality: str = ""
    recorder: str = ""


class ExpenseIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    kind: str = ""
    amount: str = ""
    invoice: str = ""
    buyer_filled: bool = Field(default=False, alias="buyerFilled")
    tax_id_filled: bool = Field(default=False, alias="taxIdFilled")


@router.get("/catalog")
def read_catalog(_user: User = Depends(current_user)) -> dict:
    return {"shelves": catalog_by_shelf()}


@router.post("/lookup")
def run_lookup(payload: LookupIn, _user: User = Depends(current_user)) -> dict:
    return lookup(payload.question)


@router.post("/log")
def run_log(payload: LogIn, _user: User = Depends(current_user)) -> dict:
    return build_log(payload.model_dump(by_alias=True))


@router.post("/expense")
def run_expense(payload: ExpenseIn, _user: User = Depends(current_user)) -> dict:
    return check_expense(payload.model_dump(by_alias=True))
