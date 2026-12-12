"use client";
import { AlertModal } from "@ui/components/client";
import { getObjectParticle } from "@core/utils/korean-particle";

interface ActionConfirmModalProps {
  isOpen: boolean;
  target: string;
  action: string;
  description?: string;
  onClose: () => void;
  onConfirm: () => void;
  cancelLabel?: string;
  confirmLabel?: string;
}

/** 서버 상태를 변경하는 수정·취소 계열 동작의 공통 확인 모달입니다. */
export function ActionConfirmModal({
  isOpen,
  target,
  action,
  description,
  onClose,
  onConfirm,
  cancelLabel = "취소",
  confirmLabel = action,
}: ActionConfirmModalProps) {
  const objectParticle = getObjectParticle(target);

  return (
    <AlertModal
      isOpen={isOpen}
      description={
        description ?? `${target}${objectParticle} ${action}하시겠습니까?`
      }
      descriptionClassName="w-full text-center"
      onClose={onClose}
      onConfirm={onConfirm}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
    />
  );
}
