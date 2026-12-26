import type {
  LocalContentPublicationState,
  LocalContentVisibilityState,
  OwnerSuppliedLocalContentInput,
} from "./contracts";

export type LocalContentLifecycleOperation =
  | "publish"
  | "unpublish"
  | "archive"
  | "restore";

export type LocalContentLifecycleState = Readonly<{
  publicationState: LocalContentPublicationState;
  visibilityState: LocalContentVisibilityState;
  isIndexable: false;
}>;

export type LocalContentLifecycleError =
  | "cannot-publish-archived"
  | "not-published"
  | "already-archived"
  | "not-archived";

export type LocalContentLifecycleResult =
  | Readonly<{ success: true; state: LocalContentLifecycleState }>
  | Readonly<{ success: false; error: LocalContentLifecycleError }>;

const privateState = (
  publicationState: LocalContentPublicationState,
): LocalContentLifecycleState => ({
  publicationState,
  visibilityState: "private",
  isIndexable: false,
});

export function transitionLocalContent(
  current: LocalContentPublicationState,
  operation: LocalContentLifecycleOperation,
): LocalContentLifecycleResult {
  if (operation === "publish") {
    if (current === "archived") {
      return { success: false, error: "cannot-publish-archived" };
    }
    return {
      success: true,
      state: {
        publicationState: "published",
        visibilityState: "public",
        isIndexable: false,
      },
    };
  }
  if (operation === "unpublish") {
    if (current !== "published") {
      return { success: false, error: "not-published" };
    }
    return { success: true, state: privateState("unpublished") };
  }
  if (operation === "archive") {
    if (current === "archived") {
      return { success: false, error: "already-archived" };
    }
    return { success: true, state: privateState("archived") };
  }
  if (current !== "archived") {
    return { success: false, error: "not-archived" };
  }
  return { success: true, state: privateState("draft") };
}

export function stateAfterLocalContentEdit(
  current: LocalContentPublicationState,
): LocalContentLifecycleState {
  return current === "published"
    ? privateState("draft")
    : privateState(current);
}

export function createLocalContentDraftState(): LocalContentLifecycleState {
  return privateState("draft");
}

export function ownerContentInputForEdit(
  current: LocalContentLifecycleState,
  input: OwnerSuppliedLocalContentInput,
): Readonly<{
  input: OwnerSuppliedLocalContentInput;
  state: LocalContentLifecycleState;
}> {
  return { input, state: stateAfterLocalContentEdit(current.publicationState) };
}
