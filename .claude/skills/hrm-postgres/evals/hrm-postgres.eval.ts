import { describeSkill, runSkillCases } from "../../../../evals/src/index.js";
import { cases } from "./hrm-postgres.cases.js";

describeSkill("hrm-postgres", () => runSkillCases("hrm-postgres", cases));
