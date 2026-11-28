import { describeSkill, runSkillCases } from "../../../../evals/src/index.js";
import { cases } from "./spring-backend-architecture.cases.js";

describeSkill("spring-backend-architecture", () => runSkillCases("spring-backend-architecture", cases));
