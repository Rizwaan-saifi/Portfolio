from typing import Annotated

from pydantic import BaseModel, Field, RootModel, StringConstraints, field_validator

ICONS = {"code", "chart", "layout", "calendar"}


def text(max_length: int, min_length: int = 0) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


def check_url(value: str) -> str:
    if value and not (value.startswith("http://") or value.startswith("https://")):
        raise ValueError("Links must start with http:// or https://")
    return value


class EducationItem(BaseModel):
    title: Annotated[str, text(140, 1)]
    place: Annotated[str, text(160)] = ""
    period: Annotated[str, text(60)] = ""
    note: Annotated[str, text(240)] = ""


class EducationList(RootModel):
    root: Annotated[list[EducationItem], Field(min_length=1, max_length=12)]


class SkillsPayload(RootModel):
    root: dict[str, list[str]]

    @field_validator("root")
    @classmethod
    def check(cls, value: dict[str, list[str]]) -> dict[str, list[str]]:
        if not 1 <= len(value) <= 12:
            raise ValueError("Between 1 and 12 skill groups are allowed.")
        out: dict[str, list[str]] = {}
        for name, items in value.items():
            name = name.strip()
            if not 1 <= len(name) <= 40:
                raise ValueError("Group names must be 1 to 40 characters.")
            if name in out:
                raise ValueError("Group names must be unique.")
            clean = [s.strip() for s in items if s.strip()]
            if not 1 <= len(clean) <= 40 or any(len(s) > 60 for s in clean):
                raise ValueError("Each group needs 1 to 40 skills of up to 60 characters.")
            out[name] = clean
        return out


class Project(BaseModel):
    id: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{1,40}$")
    title: Annotated[str, text(80, 1)]
    tag: Annotated[str, text(30)] = "Project"
    icon: str = "code"
    summary: Annotated[str, text(200, 1)]
    problem: Annotated[str, text(500)] = ""
    stack: list[Annotated[str, text(40, 1)]] = Field(default_factory=list, max_length=20)
    learned: Annotated[str, text(500)] = ""
    live: Annotated[str, text(300)] = ""
    github: Annotated[str, text(300)] = ""

    @field_validator("tag")
    @classmethod
    def tag_default(cls, v: str) -> str:
        return v or "Project"

    @field_validator("icon")
    @classmethod
    def icon_known(cls, v: str) -> str:
        return v if v in ICONS else "code"

    @field_validator("live", "github")
    @classmethod
    def urls_are_web_links(cls, v: str) -> str:
        return check_url(v)


class ProjectList(RootModel):
    root: Annotated[list[Project], Field(max_length=30)]


class LoginBody(BaseModel):
    passcode: Annotated[str, Field(min_length=1, max_length=200)]


class VlogBody(BaseModel):
    title: Annotated[str, text(120, 1)]
    summary: Annotated[str, text(300, 1)]
    description: Annotated[str, text(4000)] = ""
    thoughts: Annotated[str, text(2000)] = ""
    date: Annotated[str, text(40)] = ""

    @field_validator("date")
    @classmethod
    def check_date(cls, v: str) -> str:
        if not v:
            return ""
        # Accept YYYY-MM-DD cleanly
        import datetime

        try:
            datetime.date.fromisoformat(v)
        except ValueError:
            raise ValueError("Date must be in YYYY-MM-DD format.")
        return v
