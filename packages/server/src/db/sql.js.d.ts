declare module 'sql.js' {
  interface SqlJsStatic {
    Database: new (data?: ArrayLike<number> | Buffer | null) => Database;
  }

  interface QueryExecResult {
    columns: string[];
    values: Array<Array<string | number | null>>;
  }

  interface Statement {
    bind(params: Array<string | number | null>): boolean;
    step(): boolean;
    getAsObject(): Record<string, unknown>;
    reset(): void;
    free(): boolean;
  }

  interface Database {
    run(sql: string, params?: Array<string | number | null>): Database;
    exec(sql: string): QueryExecResult[];
    prepare(sql: string): Statement;
    close(): void;
  }

  export default function initSqlJs(config?: Record<string, unknown>): Promise<SqlJsStatic>;
  export { Database, SqlJsStatic, QueryExecResult, Statement };
}
