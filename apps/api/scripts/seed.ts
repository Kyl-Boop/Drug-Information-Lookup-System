import { resetDb } from '../src/db/index.ts';

const result = resetDb();
console.log('数据库已重建：' + result.drugs + ' 条药品，' + result.aliases + ' 条别名索引');
