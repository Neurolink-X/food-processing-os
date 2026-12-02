# Server boundaries

`modules/` owns business capabilities. `db/` is for data access, transaction interfaces and generated database types. `jobs/` is for background processing and event consumers. Keep route handlers focused on request validation, authorization and service calls. Each module owns its business rules. Protected reads and writes are scoped to the actor and organisation at the server and database boundaries.

See [module ownership](../../../../docs/architecture/README.md).
