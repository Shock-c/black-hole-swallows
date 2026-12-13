/**
 * 简易的对象池实现
 * 用于对象的存贮和重复使用
 * 可以有效减少对象创建开销和避免频繁的垃圾回收
 */
export default class Pool {
  constructor() {
    this.pool = [];
  }

  /**
   * 获取对象池中的对象
   * 如果对象池中没有对象，则返回 null
   */
  getItem() {
    if (this.pool.length > 0) {
      return this.pool.shift();
    }
    return null;
  }

  /**
   * 将对象放回对象池
   */
  recover(item) {
    this.pool.push(item);
  }
}
