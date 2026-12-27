"use client";

import { useState } from "react";
import type { Team, UpdateTeamDetailsRequest } from "@core/types/hackathon";
import { handleApiError } from "@core/utils/api-client";
import { Button, TextArea, TextInput } from "@ui/components/client";
import { Body, Label } from "@ui/components/server";

export function TeamDetailsEditor({
  team,
  editable,
  onSave,
}: {
  team: Team;
  editable: boolean;
  onSave: (details: UpdateTeamDetailsRequest) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: "", topic: "", description: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const name = draft.name.trim();
    const topic = draft.topic.trim();
    if (!name || !topic || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ name, topic, description: draft.description.trim() || undefined });
      setEditing(false);
    } catch (err) {
      setError(await handleApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface-gray-subtler border-border-gray-light rounded-3 space-y-3 border p-5">
      <Label size="xs" className="text-text-primary block font-bold">팀 정보</Label>
      {editing && editable ? (
        <>
          <TextInput
            id="hackathon-team-name-edit"
            title="팀 이름"
            required
            length="full"
            value={draft.name}
            maxLength={100}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <TextInput
            id="hackathon-team-topic-edit"
            title="주제"
            required
            length="full"
            value={draft.topic}
            maxLength={200}
            onChange={(event) => setDraft({ ...draft, topic: event.target.value })}
          />
          <TextArea
            id="hackathon-team-description-edit"
            title="소개"
            size="medium"
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
          {error && <p role="alert" className="text-text-danger text-body-s">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="medium" disabled={saving || !draft.name.trim() || !draft.topic.trim()} onClick={() => void save()}>
              저장
            </Button>
            <Button variant="secondary" size="medium" disabled={saving} onClick={() => setEditing(false)}>
              취소
            </Button>
          </div>
        </>
      ) : (
        <>
          <Body size="m" className="text-text-subtle">{team.topic || "주제 미정"}</Body>
          {team.description && <p className="text-text-subtle text-body-s whitespace-pre-wrap">{team.description}</p>}
          {editable && (
            <Button variant="secondary" size="medium" onClick={() => {
              setDraft({ name: team.name, topic: team.topic ?? "", description: team.description ?? "" });
              setError(null);
              setEditing(true);
            }}>
              {team.topic ? "팀 정보 수정" : "팀 정보 등록"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
