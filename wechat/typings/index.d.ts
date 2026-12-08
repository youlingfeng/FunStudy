declare const wx: {
  request(option: {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    data?: any;
    header?: Record<string, string>;
    timeout?: number;
    success?: (res: { statusCode: number; data: any; header: any }) => void;
    fail?: (err: { errMsg: string }) => void;
    complete?: () => void;
  }): any;
  getStorageSync(key: string): any;
  setStorageSync(key: string, value: any): void;
  removeStorageSync(key: string): void;
  showToast(option: { title: string; icon?: string; duration?: number }): void;
  [key: string]: any;
};

declare function App(options: any): void;
declare function Page(options: any): void;
declare function Component(options: any): void;
declare function getApp<T = any>(): T;
declare function getCurrentPages(): any[];
