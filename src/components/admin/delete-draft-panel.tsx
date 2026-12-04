import { Button } from '@/components/ui/button';

/**
 * Zona de peligro para borradores. El formulario queda dentro de un
 * `<details>` para que el borrado permanente requiera una segunda intención,
 * sin depender de JavaScript en el cliente.
 */
export function DeleteDraftPanel({ action }: { action: () => void | Promise<void> }) {
  return (
    <section className="mt-6 rounded-card border border-danger/20 bg-surface-raised p-6 shadow-card sm:p-8">
      <h2 className="text-xl font-semibold tracking-tight">Eliminar borrador</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        Se eliminarán el borrador y todos sus slugs de forma permanente. Las URL que hubiera
        usado quedarán libres para otra entrada.
      </p>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium text-danger">
          Quiero eliminar este borrador
        </summary>
        <form action={action} className="mt-3">
          <Button type="submit" variant="danger" size="md">
            Eliminar definitivamente
          </Button>
        </form>
      </details>
    </section>
  );
}
