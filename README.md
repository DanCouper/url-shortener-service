# URL Shortener Service

## Overview

Simple NodeJS-based URL shortener service.

> ### Technical Details
> Language: TypeScript
> Framework: Any (Express, NestJS, etc.)
> Deliverable: GitHub repo or ZIP with README including:
> 
> ### Setup instructions
> Example requests/responses
> Notes on design or future improvements
>
> ### The Task
> Create a simple URL Shortening Service that:
> 1. Accepts a long URL and returns a shortened version
> 2. Redirects short links to the original URL
> 3. Handles invalid or empty URLs gracefully
> Optional:
> 1. Save URLs persistently (e.g. file or database)
> 2. Add expiry time or click tracking
> 3. Include automated tests

## Setup

> **IMPORTANT**: This uses latest NodeJS (at time of writing 25.4.0). This allows running Typescript directly without flags and access to the `node:sqlite` module. Using earlier versions of Node is not likely to result in happiness.

Install deps:

```shell
npm i
```

Spin up:

```shell
npm start
```

## Assumptions/approach

This is an extremely general spec (whereas shortener services IRL normally exist for specific reasons). Rather than requesting more specific details to narrow the task, I've constructed a shortener service that handles any URLs and shortens them, a la [bit.ly](https://bitly.com/). Allows for talking about tradeoffs/optimisations for specific usecases.

The service is just a simple [Hono](https://hono.dev/) application, backed by Node's builtin SQLite3 functionality. It has a very simple web client included for interaction with the service (and essentially as an ultrabasic demo of a tiny bit of frontend work).

### Unimplemented due to time constraints

- This only runs locally.
- For deployment, Docker, Caddy & Redis. Caddy for load balancing, Redis to cache requests. Set up automated deployments on merge to main.
- 

### Persistence

#### Unimplemented features

- Soft delete and hard delete. There is a `deleted_at` column in the `short_urls` table. This would be set on delete, then a [cron?] worker could run a sweep to hard delete. Needs a bit more thought.
- Blocklist.

#### Implemented features

- First part of the service built.
- Advantages to having it in place first; it decides for me how to structure data & order of [some of] the operations.
- Decision to use SQLite rather than anything else was easy: it's builtin. It is simple, extremely lightweight, works fine for a small service, easy to test (particularly because of the ease of constructing a transient in-memory version).
- I wanted a seperate `hosts` table.
  - As I was building a _general_ service that can accept any URL, means I can store hosts once rather than for every single stored short URL.
  - If I want to **block** (or unblock!) a host, can just do it in one place.
  - If the service was to be for a specific host (see for example: internal links for a service like Twitter), then can just nix that entire piece of functionality without altering the code too much.
- Note that the scheme and the port for a given host are also stored in that table: these all represent an authority I guess you'd say, so if I wanted to block a specific scheme or ports, it's all in the right place.
- Core table is `short_urls`, which is gonna reference `hosts`.
- Final table is `clicks`, which can and should be completely seperate; it's essentially additional plugin functionality for the service.
- The queries are written in a sorta kinda repo pattern, so we've got a "repo" for each table with table-specific queries. Just a closure so can inject the Db in to run tests.

One issue with just using OotB SQLite is that there are two sources of truth for the shape of the data stored in the Db. To keep the SQL and the Typescript inline with each other, each "repo" file has a seet of tests that check that the TS marries to the Db schema defined in the SQL. This is where a query builder (or an ORM, but query builder would be my preference) would come in handy in terms of reducing chance of user error.

#### Potential next steps
