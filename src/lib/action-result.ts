import { revalidatePath } from "next/cache";
import { WorkflowError } from "@/lib/domain/workflow";

export interface ActionResult {
  error?: string;
}

/** Runs a change, refreshes every page that shows it, and turns expected errors into messages. */
export function runAction(change: () => void): ActionResult {
  try {
    change();
  } catch (error) {
    if (error instanceof WorkflowError) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  return {};
}
