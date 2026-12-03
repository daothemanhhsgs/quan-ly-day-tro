import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Skeleton,
  Upload,
  message,
} from 'antd';
import {
  InboxOutlined,
  ToolOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import MaintenanceStatusTag from '../../components/tenant-dashboard/MaintenanceStatusTag';
import PortalPage from '../../components/tenant-dashboard/PortalPage';
import {
  formatDate,
  getApiErrorMessage,
  getImageUrl,
} from '../../components/tenant-dashboard/portalUtils';

export default function TenantMaintenancePage() {
  const [form] = Form.useForm();
  const [requests, setRequests] = useState([]);
  const [fileList, setFileList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    const response = await axiosClient.get('/maintenance');
    setRequests(response.data || []);
  }, []);

  useEffect(() => {
    let active = true;
    axiosClient
      .get('/maintenance')
      .then((response) => {
        if (active) setRequests(response.data || []);
      })
      .catch((requestError) => {
        if (active) {
          const errorMessage = getApiErrorMessage(
            requestError,
            'Không thể tải lịch sử yêu cầu sửa chữa.'
          );
          setError(errorMessage);
          message.error(errorMessage);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitRequest = async (values) => {
    const formData = new FormData();
    formData.append('title', values.title);
    formData.append('description', values.description);
    fileList.forEach((file) => {
      if (file.originFileObj) formData.append('images', file.originFileObj);
    });

    setSubmitting(true);
    try {
      await axiosClient.post('/maintenance', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success('Đã gửi yêu cầu sửa chữa.');
      form.resetFields();
      setFileList([]);
      setError('');
      await loadRequests();
    } catch (requestError) {
      message.error(
        getApiErrorMessage(requestError, 'Không thể gửi yêu cầu sửa chữa.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalPage
      title="Báo sự cố / sửa chữa"
      description="Gửi yêu cầu để chủ trọ tiếp nhận và theo dõi tiến độ xử lý."
      icon={<ToolOutlined />}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section>
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Gửi yêu cầu sửa chữa
          </h2>
          {error && (
            <Alert
              className="mb-4"
              type="warning"
              showIcon
              message={error}
              description="Bạn vẫn có thể thử gửi yêu cầu nếu đang có hợp đồng thuê hiệu lực."
            />
          )}
          <Form form={form} layout="vertical" onFinish={submitRequest}>
            <Form.Item
              name="title"
              label="Tiêu đề"
              rules={[
                { required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề.' },
                { max: 120, message: 'Tiêu đề tối đa 120 ký tự.' },
              ]}
            >
              <Input placeholder="Ví dụ: Vòi nước bị rò rỉ" maxLength={120} />
            </Form.Item>
            <Form.Item
              name="description"
              label="Mô tả chi tiết"
              rules={[
                { required: true, whitespace: true, message: 'Vui lòng mô tả sự cố.' },
                { max: 2000, message: 'Mô tả tối đa 2.000 ký tự.' },
              ]}
            >
              <Input.TextArea
                rows={5}
                maxLength={2000}
                showCount
                placeholder="Mô tả vị trí và tình trạng sự cố..."
              />
            </Form.Item>
            <Form.Item label="Ảnh hiện trạng (tối đa 3 ảnh, mỗi ảnh 5 MB)">
              <Upload
                accept="image/*"
                listType="picture"
                fileList={fileList}
                beforeUpload={() => false}
                onChange={({ fileList: nextFileList }) =>
                  setFileList(nextFileList.slice(-3))
                }
                onRemove={(file) =>
                  setFileList((files) => files.filter((item) => item.uid !== file.uid))
                }
                maxCount={3}
              >
                <Button icon={<UploadOutlined />}>Chọn ảnh</Button>
              </Upload>
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Gửi yêu cầu
            </Button>
          </Form>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Lịch sử yêu cầu
          </h2>
          {loading ? (
            <Skeleton active paragraph={{ rows: 5 }} />
          ) : requests.length ? (
            <div className="space-y-3">
              {requests.map((request) => (
                <article
                  key={request._id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="mb-1 font-semibold text-slate-800">
                        {request.title}
                      </h3>
                      <p className="mb-2 text-xs text-slate-500">
                        Gửi ngày {formatDate(request.createdAt)}
                      </p>
                    </div>
                    <MaintenanceStatusTag status={request.status} />
                  </div>
                  <p className="mb-3 whitespace-pre-wrap text-sm text-slate-600">
                    {request.description}
                  </p>
                  {request.images?.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {request.images.map((image) => (
                        <a
                          key={image}
                          href={getImageUrl(image)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={getImageUrl(image)}
                            alt="Ảnh sự cố"
                            className="h-16 w-16 rounded-lg border object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  {request.adminNote && (
                    <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                      <strong>Phản hồi chủ trọ:</strong> {request.adminNote}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty
              image={<InboxOutlined className="text-4xl text-slate-300" />}
              description="Bạn chưa gửi yêu cầu sửa chữa nào."
            />
          )}
        </section>
      </div>
    </PortalPage>
  );
}
