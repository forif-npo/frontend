"use client";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  fullWidth?: boolean;
  onSearch?: () => void;
  autoFocus?: boolean;
  selectOnFocus?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}

export function SearchBar({
  value,
  onChange,
  placeholder = "목록 검색",
  ariaLabel,
  id,
  fullWidth = false,
  onSearch,
  autoFocus = false,
  selectOnFocus = false,
  inputRef,
}: SearchBarProps) {
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch?.();
  };

  return (
    <form
      className={fullWidth ? "relative w-full" : "relative w-full max-w-sm"}
      onSubmit={handleSubmit}
    >
      <Input
        id={id}
        type="text"
        role="searchbox"
        inputMode="search"
        enterKeyHint="search"
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(
          "h-10",
          (onSearch || value.length > 0) && "pr-10",
          onSearch && value.length > 0 && "pr-20",
        )}
        autoFocus={autoFocus}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(event) => selectOnFocus && event.currentTarget.select()}
      />
      {value.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "text-muted-foreground absolute top-1/2 size-9 -translate-y-1/2",
            onSearch ? "right-10" : "right-0.5",
          )}
          aria-label="검색어 지우기"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange("")}
        >
          <X />
        </Button>
      )}
      {onSearch && (
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          className="text-muted-foreground absolute right-0.5 top-1/2 size-9 -translate-y-1/2"
          aria-label="검색"
        >
          <Search />
        </Button>
      )}
    </form>
  );
}
