import { auth } from "@/auth";
import { StaffInterviewManageView } from "@/features/staff-recruitment/StaffInterviewManageView";

const PRESIDENT_TEAM = ["회장", "부회장"];

export default async function StaffInterviewManagePage({
  params,
}: {
  params: Promise<{ recruitmentId: string }>;
}) {
  // 열람자도 들어온다. 회차별 열람 권한은 API가 요청마다 검사하고, 여기서는 회장단 기능만 가른다.
  const session = await auth();
  const isPresidentTeam = PRESIDENT_TEAM.includes(session?.user?.authorityAffiliation ?? "");

  const { recruitmentId: rawRecruitmentId } = await params;
  const recruitmentId = Number(rawRecruitmentId);
  if (!Number.isInteger(recruitmentId) || recruitmentId <= 0) {
    return (
      <div className="p-8 text-center">올바르지 않은 모집 회차입니다.</div>
    );
  }
  return <StaffInterviewManageView recruitmentId={recruitmentId} isPresidentTeam={isPresidentTeam} />;
}
