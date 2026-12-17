import { useEffect, useState } from 'react';
import { perfilModerate, usuariosList } from '../api/generated/api';
import type { UsuarioCampusDto } from '../api/generated/models';
import { getErrorMessage } from '../lib/api-errors';

const input = 'mt-1 block w-full rounded-lg border bg-slate-950 p-3 text-sm';

export function ProfileModeration({ me }: { me: number }) {
  const [users, setUsers] = useState<UsuarioCampusDto[]>([]);
  const [selected, setSelected] = useState<UsuarioCampusDto>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    usuariosList({ signal: controller.signal }).then(response => {
      if (response.status === 200) setUsers(response.data.filter(u => u.idCursosUsuarios > 0 && u.idCursosUsuarios !== me));
      else setMessage('No se pudo cargar el directorio.');
    }).catch(() => {
      if (!controller.signal.aborted) setMessage('No se pudo cargar el directorio.');
    });
    return () => controller.abort();
  }, [me]);

  async function save() {
    if (!selected || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await perfilModerate(selected.idCursosUsuarios, {
        observaciones: selected.observaciones?.trim() || null,
        vehiculo: selected.vehiculo?.trim() || null,
      });
      if (result.status !== 204) throw new Error(result.data.detail ?? 'No se pudo guardar.');
      setUsers(list => list.map(u => u.idCursosUsuarios === selected.idCursosUsuarios ? selected : u));
      setMessage(`Perfil de ${selected.nombre} actualizado.`);
    } catch (error) {
      setMessage(getErrorMessage(error, 'No se pudo actualizar el perfil.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <summary className="cursor-pointer font-bold">Gestionar otros perfiles</summary>
      <fieldset className="mt-4 space-y-4" disabled={busy}>
        <label className="block">Perfil del campus
          <select className={input} value={selected?.idCursosUsuarios ?? ''} onChange={event => {
            setMessage('');
            setSelected(users.find(u => u.idCursosUsuarios === Number(event.target.value)));
          }}>
            <option value="">Elige una persona</option>
            {users.map(u => <option key={u.idCursosUsuarios} value={u.idCursosUsuarios}>
              {u.nombre} {u.apellidos} · {u.email}
            </option>)}
          </select>
        </label>
        {selected && <>
          <label className="block">Observaciones
            <textarea className={input} maxLength={500} value={selected.observaciones ?? ''}
              onChange={e => setSelected({ ...selected, observaciones: e.target.value })} />
          </label>
          <label className="block">Vehículo
            <input className={input} maxLength={150} value={selected.vehiculo ?? ''}
              onChange={e => setSelected({ ...selected, vehiculo: e.target.value })} />
          </label>
          <button type="button" onClick={() => void save()} className="rounded-lg bg-indigo-600 px-4 py-2 text-white">
            {busy ? 'Guardando…' : `Guardar perfil de ${selected.nombre}`}
          </button>
        </>}
      </fieldset>
      <p role="status" className="mt-2 text-sm">{message}</p>
    </details>
  );
}
