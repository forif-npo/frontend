"use client";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@core/utils/api-client";
import { formatClubDepartment, normalizeClubDepartment } from "@/lib/club-department";
import { getCurrentSemester, type Semester } from "@/features/semester/api";
import { addOperator } from "./api";
import type { TeamLeaderAssignment } from "./types";

interface AddOperatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => Promise<void> | void;
  targetSemesterLabel: string;
  isIncumbentPresident: boolean;
  availableDepartments: string[];
  availableTitles: string[];
  teamLeaders?: TeamLeaderAssignment[];
}

const EMPTY_FORM = { userId: "", clubDepartment: "", userTitle: "" };

export function AddOperatorDialog({
  open,
  onOpenChange,
  onAdded,
  targetSemesterLabel,
  isIncumbentPresident,
  availableDepartments,
  availableTitles,
  teamLeaders = [],
}: AddOperatorDialogProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [semester, setSemester] = useState<Semester | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const blockedLeadershipTitle =
    !isIncumbentPresident && ["회장", "부회장"].includes(form.userTitle.trim());
  const departmentOptions = Array.from(
    new Set(availableDepartments.map(normalizeClubDepartment).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "ko"));
  const titleOptions = Array.from(
    new Set(["팀원", "회장", "부회장", ...availableTitles].map((title) => title.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "ko"));
  const blockedTeamLeaderAssignment = Boolean(
    form.userTitle.trim() === "팀장" &&
      normalizeClubDepartment(form.clubDepartment) &&
      semester &&
      teamLeaders.some(
        (operator) =>
          operator.actYear === semester.act_year &&
          operator.actSemester === semester.act_semester &&
          normalizeClubDepartment(operator.department) ===
            normalizeClubDepartment(form.clubDepartment),
      ),
  );

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_FORM);
    setInlineError(null);
    const match = targetSemesterLabel.match(/^(\d{2})-(1|2)$/);
    if (match) {
      setSemester({
        act_year: 2000 + Number(match[1]),
        act_semester: Number(match[2]),
        label: targetSemesterLabel,
      });
      return;
    }
    getCurrentSemester()
      .then(setSemester)
      .catch(() => setSemester(null));
  }, [open, targetSemesterLabel]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (blockedLeadershipTitle) return;
    if (blockedTeamLeaderAssignment) {
      setInlineError("해당 학기와 부서에 이미 팀장이 지정되어 있습니다.");
      return;
    }

    const userId = Number(form.userId);
    if (!form.userId || Number.isNaN(userId)) {
      setInlineError("학번을 숫자로 입력해주세요.");
      return;
    }
    if (!normalizeClubDepartment(form.clubDepartment)) {
      setInlineError("소속 팀을 입력해주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      await addOperator({
        user_id: userId,
        act_year: semester?.act_year,
        act_semester: semester?.act_semester,
        club_department: normalizeClubDepartment(form.clubDepartment),
        user_title: form.userTitle.trim() || undefined,
      });
      toast.success(
        `${semester?.label ?? "현재 학기"} 운영진으로 추가되었습니다.`,
      );
      onOpenChange(false);
      await onAdded();
    } catch (error) {
      setInlineError(await handleApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>운영진 추가</DialogTitle>
          <DialogDescription>
            {semester?.label ?? "현재 활동 학기"} 운영진 명단에 아래 부원이 추가됩니다.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="operator-user-id">학번</Label>
            <Input
              id="operator-user-id"
              value={form.userId}
              placeholder="예: 2024111111"
              onChange={(e) => {
                setForm({ ...form, userId: e.target.value });
                setInlineError(null);
              }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="operator-department">소속 팀</Label>
            <Select
              value={form.clubDepartment || undefined}
              onValueChange={(clubDepartment) => {
                setForm({ ...form, clubDepartment });
                setInlineError(null);
              }}
            >
              <SelectTrigger id="operator-department" className="h-10">
                <SelectValue placeholder="소속 팀 선택" />
              </SelectTrigger>
              <SelectContent>
                {departmentOptions.map((department) => (
                  <SelectItem key={department} value={department}>
                    {formatClubDepartment(department)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="operator-title">직책</Label>
            <Select
              value={form.userTitle || undefined}
              onValueChange={(userTitle) => {
                setForm({ ...form, userTitle });
                setInlineError(null);
              }}
            >
              <SelectTrigger id="operator-title" className="h-10">
                <SelectValue placeholder="직책 선택 (선택 사항)" />
              </SelectTrigger>
              <SelectContent>
                {titleOptions.map((title) => (
                  <SelectItem key={title} value={title}>{title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {blockedLeadershipTitle && (
              <p className="text-muted-foreground text-xs">
                회장·부회장 직책은 현 회장만 지정할 수 있습니다.
              </p>
            )}
          </div>
        </div>

        {inlineError && (
          <p role="alert" className="text-destructive text-sm">
            {inlineError}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            취소
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || blockedLeadershipTitle}
          >
            {isSubmitting ? "추가 중..." : "추가"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
