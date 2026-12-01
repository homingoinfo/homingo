ALTER ROLE authenticator SET pgrst.db_schemas = 'public, storage, graphql_public';

NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
