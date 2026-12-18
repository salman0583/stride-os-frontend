import type { NavItem } from "../app/navigation";
import { EmptyState } from "../components/states";
import { Badge, PageHeader } from "../components/ui";

/** Placeholder for modules that are designed but not built yet. Contains no business logic or data. */
export function ModulePage({ item }: { item: NavItem }) {
  return (
    <div className="space-y-4">
      <PageHeader
        title={item.label}
        subtitle={item.summary}
        actions={<Badge variant="bronze">Planned for Phase {item.phase}</Badge>}
      />
      <EmptyState
        title="Not built yet"
        description={`${item.summary} This section is planned for Phase ${item.phase}.`}
      />
    </div>
  );
}
