import { Body } from "@ui/components/server";
import { Panel, PanelHeader } from "../shared";

export function TeamRecruitingPanel() {
  return (
    <Panel>
      <PanelHeader eyebrow="팀 편성" title="운영진이 팀을 편성하고 있습니다" />
      <Body size="s" className="text-text-subtle mt-2">
        팀 편성이 확정되면 이곳에서 팀원과 진행 상황을 확인할 수 있습니다.
      </Body>
    </Panel>
  );
}
