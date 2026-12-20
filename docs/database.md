# Database

## Overview

Kiln uses PostgreSQL as its primary platform database.

The database stores the internal data required to operate Kiln, including user accounts, authentication, database resources, applications, API keys, image metadata, and other platform information.

This database is separate from the databases that Kiln provisions for its users.

We use Bun's built-in SQL client to communicate with PostgreSQL. Database initialization and schema updates are handled through the `migrate()` function in `db.ts`.

## Users

The `users` table contains all registered users on the platform.

Users have an internal numeric ID and can be associated with external identity providers.

The table stores information such as:

- GitHub ID
- Username
- Display name
- Email address
- Avatar URL
- Primary authentication provider
- Account role
- Resource limits
- Terms of service acceptance

Users can have custom resource limits assigned through the following columns:

- `max_databases`
- `max_apps`
- `max_cdn_bytes`

These values can override the limits defined by their assigned role.

### Identities

The `identities` table stores external authentication identities associated with users.

Each identity is identified by a provider and provider-specific ID.

This allows users to associate multiple authentication providers with a single Kiln account.

Currently, the schema supports storing provider identities independently of the user's primary provider.

### Sessions

The `sessions` table stores active user sessions.

Sessions are associated with a user and have an expiration timestamp.

Deleting a user automatically deletes their associated sessions.

### Auth Events

The `auth_events` table records authentication-related events.

Events can include:

- Event type
- Associated user
- IP address
- User agent
- Timestamp

The user reference is nullable so authentication events can remain in the database even if the associated user is deleted.

### API Keys

The `api_keys` table stores user API keys.

API keys are stored as hashes rather than storing the original key directly.

The table includes:

- Key ID
- Associated user
- Key name
- Key hash
- Key prefix
- Scopes
- Creation timestamp
- Last used timestamp

API keys support scopes to control which platform resources they can access.

### GitHub Links

The `github_links` table stores GitHub authorization information associated with a user.

It contains the user's GitHub token and granted scopes.

### GitHub Tokens

The `github_tokens` table stores GitHub access tokens and their expiration timestamps.

### Codeberg Tokens

The `codeberg_tokens` table stores Codeberg authentication credentials.

It supports access tokens, refresh tokens, and token expiration timestamps.

## Databases

The `databases` table stores the database instances provisioned for Kiln users.

Each database belongs to a user and contains the information required to identify and manage its runtime instance.

Stored information includes:

- Database ID
- Owner
- Name
- Database engine
- Container identifier
- Volume identifier
- Port
- Username
- Password
- Status
- Webhook URL
- Allowed origins
- Creation timestamp

The currently supported database types defined in the schema are:

- `redis`
- `postgres`
- `sqlite`
- `mongo`

Database names must be unique per user, and each database is assigned a unique port.

### Database Members

The `database_members` table allows users to share database resources with other users.

Members can be assigned one of two roles:

- `member`
- `manager`

Each membership is associated with a database and a user.

A database and user combination can only have one membership.

Deleting a database or user automatically removes the associated memberships.

### Database Invites

The `database_invites` table stores invitations to access shared databases.

Invitations contain a hashed token, the database being shared, the user who created the invitation, and an expiration timestamp.

Deleting the associated database or creator removes the invitation.

### Database Keys

The `database_keys` table stores API keys associated with individual databases.

These keys are separate from the user's platform API keys.

Each key contains:

- Key ID
- Associated database
- Key name
- Key hash
- Key prefix
- Creator
- Creation timestamp
- Last used timestamp

Deleting a database automatically removes its associated keys.

### Database Metrics

The `db_metrics` table stores metrics associated with user databases.

Each record contains a database ID, timestamp, and JSONB data payload.

The database ID and timestamp form the composite primary key.

### Retained WebSocket Data

The `ws_retained` table stores retained data for database-specific WebSocket channels.

Each record contains a database ID, channel name, data, and last update timestamp.

A database can only have one retained value per channel.

## Applications

The `apps` table stores applications deployed to Kiln.

Each application belongs to a user and contains information about its source repository and deployment configuration.

Stored information includes:

- Application ID
- Owner
- Name
- Slug
- Repository URL
- Repository reference
- Git provider
- GitHub repository ID
- GitHub installation ID
- Codeberg repository ID
- Webhook information
- Repository privacy setting
- Automatic deployment setting
- Creation timestamp

Application names must be unique per user, and application slugs must be globally unique.

### Application Environment Variables

The `app_env` table stores environment variables associated with applications.

Each record contains an application ID, variable key, and value.

The application ID and key form the composite primary key, meaning an application cannot have duplicate environment variable names.

Deleting an application automatically removes its environment variables.

### Application Domains

The `app_domains` table stores custom domains associated with applications.

Each domain contains:

- Domain ID
- Associated application
- Domain name
- Verification token
- Verification status
- Cloudflare ID
- Additional details
- Creation timestamp
- Last checked timestamp

Each application can only have one record for a given domain.

A unique partial index also prevents multiple non-unverified domain records from using the same domain.

### Application Metrics

The `app_metrics` table stores metrics associated with deployed applications.

Each record contains an application ID, timestamp, and JSONB data payload.

The application ID and timestamp form the composite primary key.

### Migrations

The `migrations` table tracks database migration operations.

It stores information about migration jobs, including:

- Migration ID
- User
- Associated database
- Migration number
- Migration name
- Provider
- Database engine
- Status
- Current phase
- Completion percentage
- Error information
- Creation timestamp
- Completion timestamp

The database reference is nullable so migration records can remain after the associated database is deleted.

## CDN and Images

### Images

The `images` table stores metadata for images uploaded to Kiln.

The table does not store the actual image files. Instead, it stores references and metadata associated with the files handled by the CDN.

Each image contains:

- Image ID
- Owner
- Image name
- MIME type
- Image kind
- Variants
- Total storage size in bytes
- Creation timestamp

The `variants` column uses JSONB to store information about the different image variants.

The `bytes` column tracks the total size of an image's variants.

Deleting a user automatically removes their associated image records.

## Platform Configuration and Limits

### Role Limits

The `role_limits` table defines resource limits for different user roles.

Currently, the initial defaults include:

| Role      | Max Databases |  Max Apps | CDN Storage |
| --------- | ------------: | --------: | ----------: |
| `default` |             5 |         3 |       1 GiB |
| `beta`    |            10 |        10 |      10 GiB |
| `admin`   |     Unlimited | Unlimited |   Unlimited |

A `NULL` limit represents an unlimited allowance.

These values are inserted during database initialization and are not overwritten if the role already exists.

Individual users can also have custom limits through the `users` table.

### Beta Invites

The `beta_invites` table stores invitations for access to Kiln's beta program.

Each invitation contains:

- Invitation ID
- Hashed invitation token
- Email address
- Optional note
- Creator
- Creation timestamp
- Expiration timestamp
- Usage timestamp
- User who redeemed the invitation

The creator and redeemed user references are nullable so invitation records can remain if those users are deleted.

### Terms of Service

Terms of service acceptance is tracked directly on the `users` table.

The following fields are used:

- `tos_accepted_at` - When the user accepted the terms.
- `tos_version` - Which version of the terms the user accepted.

## Activity and Logging

### Activity Log

The `activity_log` table stores activity associated with user accounts.

Records can describe actions performed on resources and include:

- Activity type
- Target type
- Target ID
- Target name
- Actor
- Additional JSONB details
- Notification flag
- Read timestamp
- Creation timestamp

The table includes indexes for retrieving recent activity and unread notifications.

### Email Log

The `email_log` table tracks emails sent by Kiln.

Each record contains:

- Associated user
- Email type
- Recipient
- Delivery status
- Provider message ID
- Error information
- Creation timestamp

This allows Kiln to keep track of email delivery attempts and associated errors.

## Referrals

Kiln has a referral system consisting of two tables.

### Referrals

The `referrals` table stores successful referral relationships between users.

Each record contains a referrer, a referred user, and a creation timestamp.

A user can only be referred once, and users cannot refer themselves.

### Referral Clicks

The `referral_clicks` table tracks referral link visits.

It stores:

- Referrer ID
- Visit date
- Visitor identifier

The composite primary key prevents the same visitor from being counted more than once per referrer per day.

The `referral_public` field on the `users` table tracks whether a user has decided to make their referrals public.

## Database Relationships and Deletion

Kiln uses PostgreSQL foreign keys to maintain relationships between records.

Several tables use cascading deletion to ensure that dependent records are removed when their parent resource is deleted.

Examples include:

- Deleting a user removes their sessions, applications, databases, and associated API keys.
- Deleting an application removes its environment variables, domains, and metrics.
- Deleting a database removes its members, invitations, database keys, metrics, and retained WebSocket data.
- Deleting a user removes their associated GitHub and Codeberg credentials.

Some records intentionally use `SET NULL` instead of cascading deletion so historical records can remain after their associated user or resource is removed.

## Schema Initialization

The database schema is initialized and updated through the `migrate()` function in `db.ts`.

The function uses `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` statements to apply schema changes.

Default role limits are inserted during initialization without overwriting existing values.

The schema is maintained alongside the API application.
