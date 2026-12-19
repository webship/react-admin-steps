import { Create, DataTable, Edit, EmailField, List, SimpleForm, TextInput, email, required } from 'react-admin';

// Only an administrator sees the authors (canAccess in the authProvider, and the server's rule).
export const AuthorList = () => (
    <List sort={{ field: 'name', order: 'ASC' }}>
        <DataTable rowClick="edit">
            <DataTable.Col source="name" />
            <DataTable.Col source="email" field={EmailField} />
        </DataTable>
    </List>
);

const AuthorForm = () => (
    <SimpleForm>
        <TextInput source="name" validate={required()} />
        <TextInput source="email" validate={[required(), email()]} />
    </SimpleForm>
);

export const AuthorEdit = () => (
    <Edit>
        <AuthorForm />
    </Edit>
);

export const AuthorCreate = () => (
    <Create redirect="list">
        <AuthorForm />
    </Create>
);
