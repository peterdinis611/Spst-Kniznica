import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Admin, Layout, Resource, testDataProvider, testI18nProvider } from "react-admin";
import type { AuthProvider, LayoutProps } from "react-admin";
import ListIcon from "@mui/icons-material/List";
import { AdminMenu } from "./AdminMenu";

function authProvider(permissions: string[]): AuthProvider {
  return {
    login: () => Promise.resolve(),
    logout: () => Promise.resolve(),
    checkAuth: () => Promise.resolve(),
    checkError: () => Promise.resolve(),
    getPermissions: () => Promise.resolve(permissions),
  };
}

const StubList = () => <div className="p-6">Obsah správy</div>;

function MenuStory({ permissions }: { permissions: string[] }) {
  return (
    <Admin
      dataProvider={testDataProvider()}
      authProvider={authProvider(permissions)}
      i18nProvider={testI18nProvider()}
      layout={(props: LayoutProps) => <Layout {...props} menu={AdminMenu} />}
      requireAuth={false}
      title="SPST správa (story)"
    >
      <Resource name="books" list={StubList} icon={ListIcon} options={{ label: "Knihy" }} />
    </Admin>
  );
}

const meta = {
  title: "Admin/AdminMenu",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Administrator: Story = {
  name: "Administrátor",
  render: () => <MenuStory permissions={["Admin"]} />,
};

export const Librarian: Story = {
  name: "Knihovník",
  render: () => <MenuStory permissions={["Librarian"]} />,
};
