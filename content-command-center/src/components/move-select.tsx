"use client";

import { moveIdea } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { IDEA_COLUMNS, type IdeaColumn } from "@/lib/board";

export function MoveSelect({ id, value }: { id: string; value: IdeaColumn }) {
  return (
    <form action={asFormAction(moveIdea)} className="move">
      <input type="hidden" name="id" value={id} />
      <select
        name="column"
        defaultValue={value}
        aria-label="Move idea"
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        {IDEA_COLUMNS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </form>
  );
}
