import { Plural, Trans } from '@lingui/react/macro';
import type { FieldsTable as Fields } from '../api/client';
import { ClassChips } from './ClassChips';
import { ItemLink } from './ItemLink';
import { RecordLink } from './RecordLink';

/** "Todos os campos" do registro (recolhido), com os valores brutos do elements.data. */
export function FieldsTable({ fields, open = false }: { fields: Fields; open?: boolean }) {
  const addonList = fields.addonList;
  const shown = fields.rows.length;
  const total = fields.total;
  const listName = fields.listName;
  return (
    <section className="card panel-card">
      <details open={open}>
        <summary>
          <h2 className="panel-title" style={{ display: 'inline' }}>
            <Trans>Todos os campos</Trans>{' '}
            <span className="tag tag-neutral">
              <Plural value={shown} one={`# preenchido de ${total}`} other={`# preenchidos de ${total}`} />
            </span>
          </h2>
        </summary>
        <p className="muted">
          <Trans>Valores brutos do elements.data ({listName}); campos zerados e vazios ficam ocultos.</Trans>
        </p>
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
