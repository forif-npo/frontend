import { auth } from "@/auth";
import { StaffApplicationsView } from "@/features/staff-recruitment/StaffApplicationsView";

const PRESIDENT_TEAM = ["회장", "부회장"];

export default async function StaffApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ recruitmentId?: string }>;
}) {
  const { recruitmentId: rawRecruitmentId } = await searchParams;
  const recruitmentId = Number(rawRecruitmentId);
  const session = await auth();
  return (
    <StaffApplicationsView
      isPresidentTeam={PRESIDENT_TEAM.includes(session?.user?.authorityAffiliation ?? "")}
      initialRecruitmentId={
        Number.isInteger(recruitmentId) && recruitmentId > 0
          ? recruitmentId
          : undefined
      }
    />
  );
}
