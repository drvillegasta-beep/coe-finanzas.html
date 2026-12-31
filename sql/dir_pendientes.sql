-- ═══ PENDIENTES DEL DIRECTOR (pendientes.html) ═══
-- Tablas nuevas, protegidas desde el inicio: cada quien ve solo lo suyo, con sesión segura de Finanzas.
-- No modifica ninguna tabla existente.

create table public.dir_columnas (
  id uuid primary key default gen_random_uuid(),
  propietario uuid not null references public.fin_usuarios(id),
  sede text not null check (length(sede) between 1 and 40),
  grupo text not null check (length(grupo) between 1 and 40),
  orden int not null default 0,
  motivo text,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, propietario),
  unique (propietario, sede, grupo)
);

create table public.dir_pendientes (
  id uuid primary key default gen_random_uuid(),
  propietario uuid not null references public.fin_usuarios(id),
  columna_id uuid not null,
  titulo text not null check (length(btrim(titulo)) between 1 and 300),
  detalle text,
  prioridad text not null default 'moderado' check (prioridad in ('critico','moderado','no_critico')),
  estado text not null default 'abierto' check (estado in ('abierto','cumplido','cancelado')),
  fecha date,
  aviso_at timestamptz,
  avisado_at timestamptz,
  responsable text,
  origen text not null default 'texto' check (origen in ('texto','voz','claude')),
  cumplido_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, propietario),
  foreign key (columna_id, propietario) references public.dir_columnas(id, propietario)
);
create index dir_pendientes_abiertos on public.dir_pendientes (propietario, columna_id) where estado = 'abierto';
create index dir_pendientes_aviso on public.dir_pendientes (aviso_at) where estado = 'abierto' and avisado_at is null and aviso_at is not null;

create table public.dir_anexos (
  id uuid primary key default gen_random_uuid(),
  propietario uuid not null references public.fin_usuarios(id),
  pendiente_id uuid not null,
  tipo text not null check (tipo in ('whatsapp','transferencia','otro')),
  nombre text not null,
  ruta text not null unique,
  bytes bigint,
  created_at timestamptz not null default now(),
  foreign key (pendiente_id, propietario) references public.dir_pendientes(id, propietario)
);
create index dir_anexos_pend on public.dir_anexos (pendiente_id);

-- Máximo 10 urgentes abiertos por columna; fechas de cumplido y reinicio del aviso
create or replace function public.dir__pend_reglas() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if new.estado = 'cumplido' then
    if tg_op = 'INSERT' or old.estado <> 'cumplido' then new.cumplido_at := now(); end if;
  else new.cumplido_at := null; end if;
  if tg_op = 'UPDATE' and new.aviso_at is distinct from old.aviso_at then new.avisado_at := null; end if;
  if new.estado = 'abierto' and new.prioridad = 'critico'
     and (tg_op = 'INSERT' or old.estado <> 'abierto' or old.prioridad <> 'critico' or old.columna_id <> new.columna_id) then
    perform pg_advisory_xact_lock(hashtext('dir_col:' || new.columna_id::text));
    if (select count(*) from public.dir_pendientes p where p.columna_id = new.columna_id and p.estado = 'abierto' and p.prioridad = 'critico' and p.id <> new.id) >= 10 then
      raise exception 'limite_10';
    end if;
  end if;
  return new;
end $$;
create trigger dir_pend_reglas before insert or update on public.dir_pendientes for each row execute function public.dir__pend_reglas();

-- Protección por usuario
alter table public.dir_columnas enable row level security;
alter table public.dir_pendientes enable row level security;
alter table public.dir_anexos enable row level security;
revoke all on public.dir_columnas, public.dir_pendientes, public.dir_anexos from anon, authenticated;
grant select, insert, update on public.dir_columnas, public.dir_pendientes to authenticated;
grant select, insert, delete on public.dir_anexos to authenticated;
create policy dir_col_mio on public.dir_columnas for all to authenticated
  using (propietario = (select public.fin__sesion_uid())) with check (propietario = (select public.fin__sesion_uid()));
create policy dir_pend_mio on public.dir_pendientes for all to authenticated
  using (propietario = (select public.fin__sesion_uid())) with check (propietario = (select public.fin__sesion_uid()));
create policy dir_anx_mio on public.dir_anexos for all to authenticated
  using (propietario = (select public.fin__sesion_uid())) with check (propietario = (select public.fin__sesion_uid()));

-- Archivos privados (chats de WhatsApp y comprobantes): carpeta = id del usuario
insert into storage.buckets (id, name, public, file_size_limit) values ('dir-anexos', 'dir-anexos', false, 26214400);
create policy dir_anexos_ver on storage.objects for select to authenticated
  using (bucket_id = 'dir-anexos' and (storage.foldername(name))[1] = (select public.fin__sesion_uid())::text);
create policy dir_anexos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'dir-anexos' and (storage.foldername(name))[1] = (select public.fin__sesion_uid())::text);
create policy dir_anexos_quitar on storage.objects for delete to authenticated
  using (bucket_id = 'dir-anexos' and (storage.foldername(name))[1] = (select public.fin__sesion_uid())::text);

-- Widget (solo lectura) con el mismo enlace del widget de Finanzas
create or replace function public.dir_widget(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v uuid; hoy date := (now() at time zone 'America/Mexico_City')::date; r jsonb;
begin
  select w.usuario_id into v from fin_widget_tokens w join fin_usuarios u on u.id = w.usuario_id where w.token = p_token and w.activo and u.activo;
  if v is null then return jsonb_build_object('ok', false, 'error', 'enlace_invalido'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'sede', c.sede, 'grupo', c.grupo,
      'n', (select count(*) from dir_pendientes p where p.columna_id = c.id and p.estado = 'abierto'),
      'urg', (select count(*) from dir_pendientes p where p.columna_id = c.id and p.estado = 'abierto' and p.prioridad = 'critico'),
      'venc', (select count(*) from dir_pendientes p where p.columna_id = c.id and p.estado = 'abierto' and p.fecha < hoy),
      'top', (select coalesce(jsonb_agg(x.j order by x.o), '[]'::jsonb) from (
          select jsonb_build_object('id', p.id, 't', left(p.titulo, 70), 'p', p.prioridad, 'd', hoy - p.fecha) j,
                 row_number() over (order by case p.prioridad when 'critico' then 0 when 'moderado' then 1 else 2 end, p.fecha nulls last, p.created_at) o
            from dir_pendientes p where p.columna_id = c.id and p.estado = 'abierto' order by o limit 3) x)
    ) order by c.orden), '[]'::jsonb) into r from dir_columnas c where c.propietario = v and c.activa;
  return jsonb_build_object('ok', true, 'cols', r, 'actualizado', to_char(now() at time zone 'America/Mexico_City', 'HH24:MI'));
end $$;
revoke all on function public.dir_widget(text) from public;
grant execute on function public.dir_widget(text) to anon, authenticated;

-- Recordatorios con hora: aviso al iPhone por los avisos push de Finanzas
create or replace function public.dir__avisar() returns int language plpgsql security definer set search_path = public as $$
declare l jsonb; n int;
begin
  with v as (
    select p.id from dir_pendientes p where p.estado = 'abierto' and p.avisado_at is null and p.aviso_at <= now() order by p.aviso_at limit 20 for update skip locked
  ), u as (
    update dir_pendientes p set avisado_at = now() from v where p.id = v.id returning p.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('usuario_id', u.propietario, 'title', 'Recordatorio · ' || c.sede || ' · ' || c.grupo, 'body', u.titulo,
      'tag', 'dir-' || u.id, 'url', 'https://drvillegasta-beep.github.io/coe-finanzas.html/pendientes.html#p:' || u.id)), '[]'::jsonb), count(*)
    into l, n from u join dir_columnas c on c.id = u.columna_id;
  if n > 0 then perform public.fin__avisos_disparar(jsonb_build_object('momento', 'caja', 'directo', l)); end if;
  return n;
end $$;
revoke all on function public.dir__avisar() from public, anon, authenticated;
revoke all on function public.dir__pend_reglas() from public, anon, authenticated;
select cron.schedule('dir_avisar_5min', '*/5 * * * *', 'select public.dir__avisar()');

-- Las 4 columnas del Director
insert into public.dir_columnas (propietario, sede, grupo, orden)
select u.id, x.sede, x.grupo, x.orden from public.fin_usuarios u,
 (values ('Morelia','Personal',1),('Morelia','Administración',2),('Tacámbaro','Personal',3),('Tacámbaro','Administración',4)) x(sede, grupo, orden)
where u.usuario = 'antonio' and u.activo;
