import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deleteDeliveryAddress,
  loadDeliveryAddresses,
  saveDeliveryAddress,
  setDefaultDeliveryAddress,
} from '../address-service.js';

const address = {
  recipientName: '바람 고객',
  phone: '010-1234-5678',
  postalCode: '12345',
  address: '서울시 어딘가',
  addressDetail: '101호',
  isDefault: true,
};

test('배송지 조회는 기본 배송지와 등록일 순으로 정렬', async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push(['from', table]);
      return {
        select(columns) {
          calls.push(['select', columns]);
          return {
            order(column, options) {
              calls.push(['order', column, options]);
              return {
                order(secondColumn, secondOptions) {
                  calls.push(['order', secondColumn, secondOptions]);
                  return Promise.resolve({ data: [], error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  assert.deepEqual(await loadDeliveryAddresses(client), []);
  assert.deepEqual(calls, [
    ['from', 'delivery_addresses'],
    ['select', 'id,recipient_name,phone,postal_code,address,address_detail,is_default,created_at'],
    ['order', 'is_default', { ascending: false }],
    ['order', 'created_at', { ascending: false }],
  ]);
});

test('신규 배송지는 user_id 없이 저장하고 요청 시 기본 배송지로 설정', async () => {
  const calls = [];
  const client = {
    from(table) {
      assert.equal(table, 'delivery_addresses');
      return {
        insert(record) {
          calls.push(['insert', record]);
          return {
            select(column) {
              assert.equal(column, 'id');
              return {
                single() {
                  return Promise.resolve({ data: { id: 'address-1' }, error: null });
                },
              };
            },
          };
        },
      };
    },
    rpc(functionName, parameters) {
      calls.push(['rpc', functionName, parameters]);
      return Promise.resolve({ error: null });
    },
  };

  const id = await saveDeliveryAddress(client, null, address);
  assert.equal(id, 'address-1');
  assert.deepEqual(calls, [
    ['insert', {
      recipient_name: '바람 고객',
      phone: '010-1234-5678',
      postal_code: '12345',
      address: '서울시 어딘가',
      address_detail: '101호',
      is_default: false,
    }],
    ['rpc', 'set_default_delivery_address', { target_address_id: 'address-1' }],
  ]);
});

test('배송지 수정은 전달된 행 ID만 갱신', async () => {
  let updatedRecord;
  let updatedId;
  const client = {
    from() {
      return {
        update(record) {
          updatedRecord = record;
          return {
            eq(column, id) {
              assert.equal(column, 'id');
              updatedId = id;
              return {
                select() {
                  return {
                    maybeSingle() {
                      return Promise.resolve({ data: { id }, error: null });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
    rpc() {
      return Promise.resolve({ error: null });
    },
  };

  await saveDeliveryAddress(client, 'address-2', { ...address, isDefault: false });
  assert.equal(updatedId, 'address-2');
  assert.equal(updatedRecord.is_default, false);
  assert.equal(Object.hasOwn(updatedRecord, 'user_id'), false);
});

test('기본 배송지 변경은 전용 RPC 사용', async () => {
  let request;
  const client = {
    rpc(functionName, parameters) {
      request = [functionName, parameters];
      return Promise.resolve({ error: null });
    },
  };

  await setDefaultDeliveryAddress(client, 'address-3');
  assert.deepEqual(request, [
    'set_default_delivery_address',
    { target_address_id: 'address-3' },
  ]);
});

test('삭제 오류와 권한 없는 행은 호출자에게 전달', async () => {
  const client = {
    from() {
      return {
        delete() {
          return {
            eq() {
              return {
                select() {
                  return {
                    maybeSingle() {
                      return Promise.resolve({ data: null, error: null });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  await assert.rejects(
    deleteDeliveryAddress(client, 'other-user-address'),
    /수정 권한이 없습니다|삭제 권한이 없습니다/
  );
});
