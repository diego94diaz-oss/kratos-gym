-- ============================================================
--  ENTRENAMIENTO — Migración Fase 5: zona de las fotos de progreso
--  Separa las fotos de tren superior y de pierna (2026-12-14).
--  Solo agrega una columna opcional: no modifica ni borra datos.
--  Las fotos anteriores quedan con zona NULL ("sin zona") y se
--  pueden reclasificar desde la app tocándolas.
--  Ejecutar en: Supabase > SQL Editor > New query. Idempotente.
--  Rollback: alter table progress_photos drop column zona;
-- ============================================================

alter table progress_photos add column if not exists zona text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'progress_photos_zona_check') then
    alter table progress_photos add constraint progress_photos_zona_check
      check (zona is null or zona in ('superior', 'pierna'));
  end if;
end $$;
