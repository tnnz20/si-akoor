.DEFAULT_GOAL := help
.PHONY: help install dev build start lint lint-fix typecheck format format-check compose-up compose-down db-generate db-migrate db-push db-seed db-seed-admin db-seed-employees db-seed-surveys db-seed-apel db-studio

ENGINE ?= $(if $(engine),$(engine),podman)

DB_SEED_ARGS := $(strip $(if $(filter true,$(ssh)),--ssh) $(if $(file),--file "$(file)") $(if $(filter true,$(force)),--force-update))
DB_SEED_ADMIN_ARGS := $(strip $(if $(filter true,$(ssh)),--ssh) $(if $(filter true,$(force)),--force-update))
DB_SEED_SURVEYS_ARGS := $(strip $(if $(filter true,$(ssh)),--ssh) $(if $(filter true,$(allow_sample)),--allow-sample-seed))

help:
	@echo "Application:"
	@echo "  dev                Start React Router dev server"
	@echo "  install            Install dependencies"
	@echo "  build              Build production application"
	@echo "  start              Start production server"
	@echo "  lint               Run ESLint"
	@echo "  lint-fix           Fix ESLint issues"
	@echo "  typecheck          Run TypeScript check"
	@echo "  format             Format files with Prettier"
	@echo "  format-check       Check formatting with Prettier"
	@echo ""
	@echo "Database & Containers:"
	@echo "  compose-up         Start compose services (pass engine=docker, default: podman)"
	@echo "  compose-down       Stop compose services (pass engine=docker, default: podman)"
	@echo "  db-generate        Generate Drizzle migrations"
	@echo "  db-migrate         Run Drizzle migrations (pass ssh=true for SSH tunnel)"
	@echo "  db-push            Push Drizzle schema to database"
	@echo "  db-seed            Run all database seeders (pass ssh=true, file=<path>, force=true)"
	@echo "  db-seed-admin      Seed admin account only (pass ssh=true, force=true to reset from .env)"
	@echo "  db-seed-employees  Seed employees from CSV (pass ssh=true, file=<path>, force=true)"
	@echo "  db-seed-surveys    Seed sample surveys (pass ssh=true, allow_sample=true)"
	@echo "  db-seed-apel       Seed sample apel sessions (pass ssh=true, allow_sample=true)"
	@echo "  db-studio          Launch Drizzle Studio"

install:
	npm install

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

lint:
	npm run lint

lint-fix:
	npm run lint:fix

typecheck:
	npm run typecheck

format:
	npm run format

format-check:
	npm run format:check

compose-up:
	$(ENGINE) compose up -d

compose-down:
	$(ENGINE) compose down

db-generate:
	npm run db:generate

db-migrate:
	npm run db:migrate $(if $(filter true,$(ssh)),-- --ssh)

db-push:
	npm run db:push

db-seed:
	npm run db:seed $(if $(DB_SEED_ARGS),-- $(DB_SEED_ARGS))

db-seed-admin:
	npm run db:seed:admin $(if $(DB_SEED_ADMIN_ARGS),-- $(DB_SEED_ADMIN_ARGS))

db-seed-employees:
	npm run db:seed:employees $(if $(DB_SEED_ARGS),-- $(DB_SEED_ARGS))

db-seed-surveys:
	npm run db:seed:surveys $(if $(DB_SEED_SURVEYS_ARGS),-- $(DB_SEED_SURVEYS_ARGS))

db-seed-apel:
	npm run db:seed:apel $(if $(DB_SEED_SURVEYS_ARGS),-- $(DB_SEED_SURVEYS_ARGS))

db-studio:
	npm run db:studio
