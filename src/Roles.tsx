import { useState } from "react";
import type { Office, Team } from "./Board";

// Indexed by the persisted department theme, independent of floor or slot.
const presets = [
  "Product Manager|제품 관리자;Product Analyst|제품 분석가;Product Owner|제품 책임자",
  "Software Engineer|소프트웨어 엔지니어;Frontend Engineer|프론트엔드 엔지니어;Backend Engineer|백엔드 엔지니어;Hardware Engineer|하드웨어 엔지니어;DevOps Engineer|데브옵스 엔지니어",
  "Research Scientist|연구원;Research Engineer|연구 엔지니어;Research Analyst|연구 분석가",
  "Growth Manager|성장 관리자;Content Marketer|콘텐츠 마케터;Brand Strategist|브랜드 전략가",
  "Product Designer|제품 디자이너;UX Designer|UX 디자이너;Graphic Designer|그래픽 디자이너",
  "Accountant|회계 담당자;Financial Analyst|재무 분석가;Controller|재무 관리 책임자",
  "Legal Counsel|법률 고문;Compliance Officer|준법 담당자;Ethics Officer|윤리 담당자",
  "Strategy Analyst|전략 분석가;Business Planner|사업 기획자;Program Manager|프로그램 관리자",
  "Recruiter|채용 담당자;HR Partner|인사 파트너;Training Specialist|교육 담당자",
  "Support Specialist|고객 지원 담당자;Support Engineer|지원 엔지니어;Customer Success Manager|고객 성공 관리자",
  "Data Analyst|데이터 분석가;Data Scientist|데이터 과학자;Data Engineer|데이터 엔지니어",
  "Security Analyst|보안 분석가;Security Engineer|보안 엔지니어;Incident Responder|사고 대응 담당자",
  "QA Engineer|품질 보증 엔지니어;Test Engineer|테스트 엔지니어;Quality Inspector|품질 검사원",
  "Safety Officer|안전 담당자;Environmental Specialist|환경 전문가;Health Officer|보건 담당자",
  "Sales Representative|영업 담당자;Account Manager|거래처 관리자;Sales Engineer|기술 영업 담당자",
  "Buyer|구매 담당자;Sourcing Specialist|소싱 전문가;Supplier Manager|공급사 관리자",
  "Logistics Coordinator|물류 담당자;Warehouse Manager|창고 관리자;Inventory Analyst|재고 분석가",
  "Production Engineer|생산 엔지니어;Process Engineer|공정 엔지니어;Production Planner|생산 기획자",
  "IT Administrator|IT 관리자;Network Engineer|네트워크 엔지니어;Help Desk Specialist|헬프데스크 담당자",
  "PR Manager|홍보 관리자;Communications Specialist|커뮤니케이션 담당자;Editor|편집자",
].map((row) =>
  (row + ";Department Head|부서장;Team Lead|팀장")
    .split(";")
    .map((pair) => pair.split("|")),
);
const labels = new Map(presets.flat().map(([en, ko]) => [en, ko]));
export function roleLabel(role: string, ko: boolean) {
  return ko ? (labels.get(role) ?? role) : role;
}
export function Roles({
  office,
  team,
  initial = "",
}: {
  office: Office;
  team: Team;
  initial?: string;
}) {
  const ko = office.language === "ko";
  const [value, set] = useState(initial);
  const roles = new Set(presets[team.theme].map((pair) => pair[0]));
  for (const person of [...office.people, ...office.former])
    if (person.team === team.id) roles.add(person.role);
  return (
    <>
      <label>
        {ko ? "직무" : "Role"}
        <select
          name="role"
          required
          value={value}
          onChange={(e) => set(e.target.value)}
        >
          <option value="" disabled>
            {ko ? "직무 선택" : "Choose a role"}
          </option>
          {Array.from(roles, (role) => (
            <option key={role} value={role}>
              {roleLabel(role, ko)}
            </option>
          ))}
          <option value="__custom__">
            {ko ? "직접 입력…" : "Custom role…"}
          </option>
        </select>
      </label>
      {value === "__custom__" && (
        <label>
          {ko ? "사용자 지정 직무" : "Custom role"}
          <input autoFocus required maxLength={36} name="customRole" />
        </label>
      )}
    </>
  );
}
