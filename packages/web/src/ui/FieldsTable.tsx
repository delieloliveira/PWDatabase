import { Plural, Trans } from '@lingui/react/macro';
import type { FieldsTable as Fields } from '../api/client';
import { ClassChips } from './ClassChips';
import { ItemLink } from './ItemLink';
import { RecordLink } from './RecordLink';

/** "Todos os campos" do registro (recolhido), com os valores brutos do elements.data. */
export function FieldsTable({ fields, open = false, id }: { fields: Fields; open?: boolean; id?: string }) {
  const addonList = fields.addonList;
  const shown = fields.rows.length;
  const total = fields.total;
  const listName = fields.listName;
  return (
    <section className="card panel-card raw-fields">
      <details open={open} id={id}>
        <summary className="raw-summary">
          <span className="raw-title">
            <h2 className="panel-title">
              <Trans>Todos os campos</Trans>{' '}
              <span className="tag tag-neutral">
                <Plural value={shown} one={`# preenchido de ${total}`} other={`# preenchidos de ${total}`} />
              </span>
            </h2>
            <span className="muted">
              <Trans>Valores brutos do elements.data ({listName}); campos zerados e vazios ficam ocultos.</Trans>
            </span>
          </span>
          {/* o summary já diz se está aberto; o rótulo do botão é só visual */}
          <span className="raw-toggle" aria-hidden="true">
            <span className="when-closed">
              <Trans>Mostrar</Trans>
            </span>
            <span className="when-open">
              <Trans>Ocultar</Trans>
            </span>
          </span>
        </summary>
        <div className="table-card">
          <table className="table fields-table">
            <tbody>
              {fields.rows.map((r) => (
                <tr key={r.field}>
                  <th scope="row" className="mono">
                    {r.field}
                  </th>
                  <td>
                    {r.kind === 'classMask' && r.classes ? (
                      <>
                        <span className="mono">{r.value}</span> <ClassChips classes={r.classes} />
                      </>
                    ) : r.kind === 'addon' && r.addon && addonList !== null ? (
                      <>
                        <span className="mono">{r.value}</span>{' '}
                        <RecordLink record={{ list: addonList, listName: 'EQUIPMENT_ADDON', id: r.addon.id, name: r.addon.text, kind: 'record' }} />
                      </>
                    ) : r.kind === 'item' && r.item ? (
                      <ItemLink item={r.item} />
                    ) : (
                      <span className="mono">{r.value}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
