const TABLE_NAME = 'delivery_addresses';
const ADDRESS_COLUMNS = 'id,recipient_name,phone,postal_code,address,address_detail,is_default,created_at';

function toRecord(address) {
  return {
    recipient_name: address.recipientName.trim(),
    phone: address.phone.trim(),
    postal_code: address.postalCode.trim(),
    address: address.address.trim(),
    address_detail: address.addressDetail.trim(),
  };
}

export async function loadDeliveryAddresses(client) {
  const { data, error } = await client
    .from(TABLE_NAME)
    .select(ADDRESS_COLUMNS)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data || [];
}

export async function saveDeliveryAddress(client, addressId, address) {
  const record = toRecord(address);
  let savedId = addressId;

  if (addressId) {
    const updateRecord = address.isDefault
      ? record
      : { ...record, is_default: false };
    const { data, error } = await client
      .from(TABLE_NAME)
      .update(updateRecord)
      .eq('id', addressId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!data) {
      throw new Error('배송지를 찾을 수 없거나 수정 권한이 없습니다.');
    }
  } else {
    const { data, error } = await client
      .from(TABLE_NAME)
      .insert({ ...record, is_default: false })
      .select('id')
      .single();

    if (error) {
      throw error;
    }
    savedId = data.id;
  }

  if (address.isDefault) {
    const { error } = await client.rpc('set_default_delivery_address', {
      target_address_id: savedId,
    });
    if (error) {
      throw error;
    }
  }

  return savedId;
}

export async function setDefaultDeliveryAddress(client, addressId) {
  const { error } = await client.rpc('set_default_delivery_address', {
    target_address_id: addressId,
  });

  if (error) {
    throw error;
  }
}

export async function deleteDeliveryAddress(client, addressId) {
  const { data, error } = await client
    .from(TABLE_NAME)
    .delete()
    .eq('id', addressId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('배송지를 찾을 수 없거나 삭제 권한이 없습니다.');
  }
}
